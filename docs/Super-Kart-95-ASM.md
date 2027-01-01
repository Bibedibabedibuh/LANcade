# Super Kart ’95 – Verbindliche Referenz für die SNES-Mechanik

Der Super-Mario-Kart-Quellcode aus dem GigaLeak ist die verbindliche Referenz für die Originalmechanik. Entscheidend ist der aktive Codepfad der US-Fassung. Die bereitgestellte USA-ROM dient zum Nachmessen. Für eigene Änderungen von Horizons wird die im Speicher gepatchte Fassung herangezogen. Gastfahrer, Zusatzitems, 200 cc, Mirror, zwölf LAN-Plätze und der schaltbare dreistufige Drift-Turbo bleiben eigenständige Erweiterungen.

Bei einem Widerspruch zuerst Region, Build, Spielmodus, Aufrufreihenfolge und Zahlenformat prüfen. Ist die aktive ASM-Routine eindeutig zugeordnet, hat sie Vorrang. Den abweichenden ROM-Befund mit Startzustand und erstem abweichenden Schritt festhalten. Bei fehlendem oder mehrdeutigem Quelltext bleiben aus Messungen erschlossene Details als vorläufig gekennzeichnet.

## Bestand und Nachweis

Der lokale Index umfasst 157 Textdateien mit 173.692 Zeilen einschließlich regionaler Varianten, Entwicklungswerkzeuge und Definitionen. Der [Quellenabgleich](../build/kart95-source-audit.mjs) prüft die SHA-256-Liste und erfasst Symbole, Deklarationen und direkte Aufrufe. Von 7.908 erkannten direkten Aufrufen haben 51 keinen gleich geschriebenen Labeltreffer. Bei dieser textuellen Suche können Varianten und Schreibweisen die Zuordnung beeinflussen. Indirekte Sprungtabellen und bedingte Assemblierung erfordern eine gesonderte Prüfung. Das Inventar ist kein vollständiger Build oder Nachweis der semantischen Gleichheit aller Routinen. Der [Archivüberblick von Retro Reversing](https://www.retroreversing.com/super-mario-kart-source-code) beschreibt den gemischten Entwicklungsstand.

```powershell
node build/kart95-source-audit.mjs "Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc" "Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps"
```

Der lokale Quellenordner `out/k95-snes-original` und die benachbarte Datei `k95-snes-original.sha256` werden nur für den Quellenabgleich benötigt. Unter `out/kart95-snes` entstehen der Index `source-audit.json` und die filterbare Vorschau `Kacheln.html`. Sie gehören nicht zum Spielpaket.

## Überprüfte Mechaniken

Die [Core-Prüfung](Super-Kart-95-Core.md) führt auch die Übergänge zwischen Rennen aus. Der Abgleich prüft die acht Einträge von `Point_inc` aus `Driver-point-e.asm` gegen die USA-ROM und die GP-Punkte. In `kart-calc.asm` prüft er die Schwelle für den Bonusversuch in `Check_1_up`, die Reihenfolge der Vergleiche bei `Same_time_goalin` und die Hundertstelkorrektur in `Corect_time`.

| Fundstelle | Umsetzung und Messung |
| --- | --- |
| `kart-data.asm` ab Zeile 17 | Je Fahrer ein Tempolimit, 16 Beschleunigungswerte, sechs Untergrundwerte und zwölf Lenkwerte. Alle 280 Einträge stimmen zwischen ASM, beiden Images und den vier Profilen in [rules.js](../app/public/kart95/rules.js) überein. Koopa bezeichnet hier Bowser, Nokonoko den Koopa-Fahrer. |
| `kart-drive.asm` ab `Lookup_accel_table` | Geschwindigkeitswort bei 1023 begrenzen und in 64er-Schritten indizieren. Alle menschlichen Fahrer verwenden die SNES-Integration in [physics.js](../app/public/kart95/physics.js). Für den Vergleich mit der Konsole den Zusatz-Turbo ausschalten. Der ursprüngliche Mini-Turbo bleibt erhalten. |
| `Item.asm` Zeilen 431–478, 1009–1067 | Die aktiven Tabellen wählen zwei Objektplätze im klassischen GP mit KI und sechs bei Match Race und Battle. In beiden ROMs bestätigt, einschließlich der Adressen der Einträge. [rivals.mjs](../app/games/kart95/rivals.mjs) nimmt den ersten freien Platz und ersetzt bei voller Belegung das älteste aktive Objekt. Vorgesetzte Hindernisse zählen mit. Beim Wiederverwenden bleiben die Positionsbruchteile erhalten. Die Begrenzung gilt in der Zweispieler-Variante mit klassischer Itemauswahl. Größere LAN-Felder und eigene Inventare behalten ihre Regeln. |
| `BGcheck-p.asm` ab `check_entry`, `BG_mirror`, `BGcheck_special` | In dieser vorhandenen Variante bleibt die letzte geprüfte Kachel ab Höhe vier erhalten. Ein weit entfernter Landepunkt hat keine direkt angrenzende Reflexionsfläche. Ab dem neunten aufeinanderfolgenden Wandkontakt erfolgt die diagonale Befreiung. [simulation.mjs](../app/games/kart95/simulation.mjs) berücksichtigt diese Fälle für die KI. Die Zuordnung der Variante zum USA-Build ist vorläufig. Jungle Ruins 3 und Bowser Castle 3 liefern voneinander unabhängige Tests. |
| `Jugem.asm` und ROM-Beobachtung | Die Verzögerung bis eine Falschfahrwarnung bei einer Lavabergung den Bildschirm verlässt, ist aus dem Ablauf in Horizons bestimmt. Der neue Vergleich auf Jungle Ruins 3 kontrolliert die Spielerposition in den Schritten 5962–6145. Eine vollständige Zuordnung aller Wartezeiten zur ASM-Routine ist offen. |

## KI und Rennanzeigen

- `kart-drive.asm` 345–410 wählt die Reihenfolge der Rivalen anhand von `nmi_counter`. Vor jedem Aufruf von `Enemy_control_200` und dem abschließenden `Enemy_control_300` wird `time_checker` geprüft. `kart-bg.asm` setzt den Abbruch in `IRQ_5`. Der Fahrstil verwendet den separaten `frame_counter`. Ausgelassene Aufträge behalten die vorherigen Registerwerte. Für den Wechsel der unteren Ansicht ist `Check_backmirror` in `kart-obj.asm` entscheidend. Die Portierung schätzt die Unterbrechungen anhand der projizierten Objekte und des Fahrzustands. Die Messdaten werden nur in den Tests gelesen.
- `Kart_jumping` in `kart-drive.asm` 823–826 löscht das obere Beschleunigungswort. Bei 150 cc kann der Bruchteil 15/16 erhalten bleiben. Während einer Bergung dreht Lakitu das Kart vor dem Lenkschritt der KI. Sobald der Zielwinkel erreicht ist, lenkt die KI frei weiter. Der Vergleich liest die Bergehöhe während des Transports und die Sprunghöhe während der Fahrt.
- `Meter.asm` 953–964 aktualisiert die obere Uhr bei ungeradem Videozähler. Die Zeitwertung läuft unabhängig davon. Die 320 Bilder aus vier GP-Starts prüfen sowohl den Zähler als auch die übertragenen Ziffern. `Set_window_bias` in `kart-bg.asm` 841–856 schreibt die Farben je Ansicht. Im US-ROM verzweigt Rang zwei bei `$84:F092` im Match Race in die rote Farbrampe. Horizons erweitert die Qualifikationsfarben der letzten Runde auf sieben Plätze. Die Anzeige nach dem Ziel behält die vier Punkteplätze. Die LAN-Siegerkorrektur ändert die Ziffer unabhängig von der bereits aktiven Farbmaske.
- Der Bildtest vergleicht die vollständig deckenden Pixel der definierten Ausschnitte mit maximal acht Stufen Differenz je RGB-Kanal. Die KI-Prüfung lässt bei umgerechneten Positionen bis zu 10⁻⁸ Kartenpixel Rundungsfehler zu. Die kürzeren Cup-Serien umfassen jeweils 2.100 Schritte ab Grün. Die beiden Richtungen nutzen dieselbe SNES-Aufzeichnung.

Mit vorhandenen lokalen Messreihen lassen sich die 19 Rivalenserien und die HUD-Prüfungen im Projektverzeichnis wiederholen.

```powershell
$env:LANCADE_KART95_PACKS='app/kart95-packs'
node tests/kart95-gp-rivals.mjs
foreach ($group in 'control','margin','audit','contact','holdout','fast','fast-check','fast-audit','coast-fast') {
  node tests/kart95-gp-rivals.mjs "--$group"
}
foreach ($group in 'fast','fast-check','fast-audit') {
  foreach ($cup in 1,2,3) { node tests/kart95-gp-rivals.mjs "--$group" --cup-index $cup }
}
node tests/kart95-gp-jobs.mjs --rivals
foreach ($view in '--match-hud','--hud-only') {
  node tests/kart95-pairs.mjs $view
  node tests/kart95-pairs.mjs $view --core
}
python tests/kart95-clock-hud.py
```

## Zwei Menschen und sechs KI-Fahrer

Für beide Kameras liegt schon beim Start ein eigener sortierter Spritesatz mit dem hinteren Nachbarn vor. Der Abstand stammt aus derselben ganzzahligen Längenrechnung wie beim Rückstoß. Beim Einfahren in einen neuen Sektor rufen `kart-bg.asm` 462–497 und `kart-calc.asm` 610–651 die Rangprüfung in Kartreihenfolge auf. Ein späterer Rückfall des zweiten Fahrers lässt einen bereits geprüften Fahrer erst bei dessen nächster Rangprüfung vorrücken.

Die ASM-Routinen bestimmen die Reihenfolge der KI-Aufträge. Der genaue Zeitpunkt von `IRQ_5` hängt auch von der Ausführungszeit der übrigen Routinen ab. [grid-budget.mjs](../app/games/kart95/grid-budget.mjs) schätzt für den Start auf Mario Circuit 1 und Alpine Pass 1 zwei Größen aus dem aktuellen Zustand. Ein Entscheidungsbaum bestimmt die Wiederholung eines Videofelds, der andere den Beginn und die Länge des KI-Durchlaufs. Nur die zugelassenen Aufträge schreiben neue Werte. Die Fahrphysik und die Zielberechnung laufen im gemeinsamen Core.

[grid-profile.mjs](../build/kart95-grid-profile.mjs) ermittelt die zulässigen Unterbrechungen aus acht lokalen Messreihen. Beim Kalibrieren werden die beobachteten KI-Register zwischen den Schritten wiederhergestellt. Das Spiel enthält nur die resultierenden Entscheidungsbäume. Beim freien Test werden ausschließlich die Eingaben und die gewählte Aufstellung vorgegeben. Die 80 Schritte ab Grün entsprechen dem erfassten Zeitfenster. Danach übernimmt die allgemeine Zeitsteuerung mit dem erreichten Videozähler.

| Prüfserie je Richtung | Starts mit vollständig gleichen Gegnerwerten | Starts mit vollständig gleichen Spielerwerten |
|---|---:|---:|
| Kalibrierung, 50 und 100 cc, Grundserie | 1.120 / 1.120 | 1.120 / 1.120 |
| Kalibrierung, 150 cc | 560 / 560 | 560 / 560 |
| Kalibrierung, sechs weitere Serien | 1.216 / 1.216 | 1.216 / 1.216 |
| Neue Eingabezeitpunkte, vorherige Zeitsteuerung | 19 / 192 | 114 / 192 |
| Neue Eingabezeitpunkte, aktuelle Zeitsteuerung | 56 / 192 | 132 / 192 |

Die unabhängige Messung `--gp-new-two` bleibt von der Kalibrierung ausgeschlossen. Zehn der 192 Starts enthalten mindestens eine abweichende Platzierung, zuvor waren es 26. Die größte Abweichung der KI beträgt 16,5323 Kartenpixel. Ein Start zählt nur bei Übereinstimmung über alle 80 Schritte. Mirror spiegelt dieselben Vergleichsdaten. Die Messung belegt weder Taktgleichheit für neue Eingaben noch vollständige Rennen auf allen Strecken.

Die folgenden Befehle setzen die lokalen Messreihen voraus. Der erste regeneriert die Entscheidungsbäume. Die Tests können auch mit den vorliegenden Bäumen ausgeführt werden.

```powershell
node build/kart95-grid-profile.mjs
$env:LANCADE_KART95_PACKS='app/kart95-packs'
foreach ($group in 'pair','pair-fast-all','duel','holdout','control','cross','follow','view','new-two') {
  node tests/kart95-launch.mjs "--gp-$group"
}
```

## Weiter nutzbare Quellen

- **Strecken und KI** – `kart-main.asm` ruft über `Playing_process10/12/14` drei Editormodule auf. `edit_1.asm` bis `edit_3.asm`, `mapedit.asm` und `runed*.asm` helfen beim Prüfen von Sektoren, Zielpunkten und Geschwindigkeitsvorgaben. `kart-enemy.asm` und `kart-calc.asm` verbinden sie mit der Fahrentscheidung. Praktischer erster Einsatz wäre eine Diagnoseansicht für Fahrziele und Tempo pro Sektor.
- **Kamera und Ton** – `Camera.asm`, `kart-pers.asm` und `Meter.asm` für Perspektive, Horizont und Anzeigen. `Doppler.asm` für vorbeifahrende Karts und GP-Gegner.
- **Treffer und Gegenstände** – `Hit.asm`, `Move.asm`, `Item.asm` und `Missile.asm` für Trefferabfolge und Wurfvektoren. `open_shot` wird aktiv benutzt. `Mount_gunfire` kehrt in dieser Fassung unmittelbar zurück. Daraus lässt sich keine fertige zusätzliche Waffe ableiten.

## Unbenutzte Inhalte

Die Kachelliste in `BGunit_set.asm` ab Zeile 226 liefert vier Turbopfeile, Öl und zwei Rampen. Gegen alle 20 Classic-Strecken und vier Arenen inklusive regulärer Objektbelegung geprüft, bleiben 38 von 56 Kombinationen aus Thema und Motiv unbenutzt. Die acht Themen verwenden dieselben Formen und setzen ihre eigenen Farbpaletten ein. Beispiele sind Öl auf Vanilla Lake und Turbopfeile auf Koopa Beach. Die Vorschau zählt bereits eine verwendete Teilkachel als Einsatz. Sie enthält ausschließlich Pixel aus der bereitgestellten USA-ROM.

`Item.asm` enthält weitere Platzlisten für vier beziehungsweise acht Objekte. Die aktive Moduswahl greift auf die Listen für zwei und sechs zu. Die Achterliste nennt einen Platz doppelt. Eine unveränderte Aktivierung wäre daher keine belastbare Erweiterung.

Die [Prototypenübersicht](https://www.mariowiki.com/List_of_Super_Mario_Kart_pre-release_and_unused_content) dokumentiert unter anderem Choco Island 3, eine Arena im Choco-Island-Stil, einen Helmfahrer und zusätzliche Podiumsszenen. Diese Funde sind getrennt von den überprüften USA-Kacheln zu behandeln. Die Vollständigkeit von Sprites, Navigation und Ereignisdaten ist dafür lokal nicht bestätigt. Classic und Horizons enthalten keine neu aktivierten Prototyp-Inhalte.

## Wiederholbare Prüfungen

- `node --test tests/kart95-slot-pool.test.mjs tests/kart95-extensions.test.mjs tests/kart95-worlds.test.mjs` prüft Platzvergabe, Gastfahrer, Items und das Durchkommen der KI auf allen 40 Rennstrecken in beiden Richtungen.
- `node tests/kart95-gp-cups.mjs` prüft 19 gespeicherte Läufe mit 184.430 Schritten. Mit `--special` kommen separat acht Läufe mit 88.222 Schritten hinzu. Beide Reihen lassen sich mit `--mirror` wiederholen. Die Aufzeichnungen umfassen auch Wiederholungsversuche. Die 27 Läufe belegen die geprüften Positionen, Steuerwerte, Rundendurchgänge, Ergebnisse und Wertungen dieser Stichprobe.
- Für den EXE-Test `node tests/kart95-browser.cjs runtime/LANcade.exe` mit `KART_CONTACT=1`, `KART_GP=1`, `KART_FAST=1` und jeweils `KART_WORLD=classic` oder `horizons` aufrufen. Der Test prüft die Lobby samt Turbo-Schalter und vergleicht den Rennstart über zwei Browser mit ROM-Messungen.

Die [vollständige Prüfliste](Super-Kart-95-Rennpruefung.md) und die [Abnahmekriterien](Super-Kart-95-Abnahme.md) gelten weiterhin.
