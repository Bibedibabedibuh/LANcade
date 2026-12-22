# Castle Carnage – Vergleich der Grafikpakete

**Empfehlung für Felsenpass.** Zuerst die Mine mit Gleisen als sichtbare Ausbaustufe, die arbeitende Schmiede während der Forschung und die Schadensporträts erproben. Damit sieht der Spieler, was sich in seiner Basis verändert. Die vorhandenen Sekundenwerte, Kosten und Kampfregeln können dabei gleich bleiben.

Der Vergleich dokumentiert den Bestand vor der Auswahl. Inzwischen sind 23 ausgewählte Grafiksätze in der Anwendung enthalten. Die [Spielanleitung](Castle-Carnage-2.md) nennt die Wellen, Effekte und Reserven. Plugins sind nicht Teil der Windows-Version.

## Lokale Sichtung

[Grafikvergleich öffnen](../out/castle-qol/Grafikvergleich.html) · [Sprite-Verzeichnis als CSV](../out/castle-qol/Sprites.csv) · [Vorschaubild](../shots/castle-grafikvergleich.png)

Die Galerie startet mit 24 Empfehlungen. Ein Klick öffnet den gewählten Satz mit allen Einzelbildern. Die Suche findet auch Teile des Archivpfads, etwa `Gnoll`, `CustomGoldMines`, `newDamagedIcons`, `DayTimeCycle` oder `AnimBlds`. Die Gruppen zeigen den jeweils ersten Fund. In der CSV stehen alle 2.426 Fundstellen inklusive Doppelungen, Bildmaßen, Format und SHA-256. Die lokalen Dateien in `out/` benötigen den danebenliegenden Ordner `bilder/`. Die Vorschau verwendet einheitlich die Waldpalette. Bei Schnee, Nacht, Sumpf und Spezialeffekten können die Originalfarben abweichen.

## Porträts und Buttons

[Einzelbilder vergleichen](../out/castle-qol/Symbole.html) · [Liste der zusätzlichen Varianten](../out/castle-qol/Symbole.csv)

344 Fundstellen enthalten 259 unterschiedliche Bildsätze im Format 46 × 38 Pixel. Verglichen wurden ihre Einzelbilder mit den vier aktiven Porträttafeln sowie den Verbrauchsgrafiken. Nach Entfernung identischer Bilder bleiben 4.033 zusätzliche Varianten, einschließlich einzelner Farbänderungen und kleiner Retuschen. Bei der Zuordnung nach erstem Fund entfallen 1.092 auf QoL, 1.733 auf Multiplayer v10 und 1.208 auf v11.

Besonders interessant sind 308 Varianten in den Schadenssätzen, 112 unter `war1heroes` und 49 unter `archerRanger`. Auch Hand-, Schwert-, Leichen- und Wegweisersymbole kommen vor. Die Vergleichsansicht verwendet die Waldpalette und zeigt beim Anklicken dieselbe Feldnummer aus der am wenigsten abweichenden Spieltafel. Die kleinen Sets mit nur vier Bildern werden mit allen Feldern verglichen. Die pixelweise Abweichung ist kein Maß für die inhaltliche Ähnlichkeit. Der Vergleich betrifft die vorhandenen Symboltafeln, unabhängig davon, welche davon gerade im HUD sichtbar sind.

## Was zusätzlich enthalten ist

| Quelle | GRP-Fundstellen | Verschiedene Dateien innerhalb der Quelle | Zusätzliche Bildsätze | Darin enthaltene Einzelbilder | Davon erstmals vorkommende Einzelbilder |
| --- | ---: | ---: | ---: | ---: | ---: |
| QoL Packs.zip | 215 | 122 | 111 | 6.319 | 2.895 |
| WC2 Patches.zip | 2.211 | 1.467 | 1.336 | 75.286 | 25.731 |
| Zusammen | 2.426 | | 1.447 | 81.605 | 28.626 |

Verglichen wurden zuerst 272 GRP-Dateien des lokalen Grundspiels und 56 aus War2Patch.mpq, danach QoL, Multiplayer v10 und v11. Die Prüfung umfasst die Dateihashes sowie die dekodierten Pixel mit Transparenz, Bildmaßen und Palettenindizes. Gleiche Frames innerhalb eines Satzes zählen bei den erstmaligen Funden nur einmal. Farbvarianten, Unterschiede in der Position oder ein anderes Bildformat können als zusätzlicher Frame zählen. Allein 52 zusätzliche Multiplayer-Sätze enthalten ausschließlich schon bekannte Frames. Die Zahlen sind keine Anzahl neuer Einheiten.

### WC2 Patches.zip

Das ZIP enthält 5.471 Dateien. Von 665 unterschiedlichen GRPs in v10 und 1.406 in v11 sind 604 identisch. **61 liegen nur in v10 und 802 nur in v11.** V10 bleibt etwa wegen seiner Wüstengebäude und einzelner Bogenschützenvarianten interessant. Von den 1.467 verschiedenen GRPs sind 63 bereits im Grundspiel, eine im Einzelpatch und 67 weitere im QoL-Paket zu finden.

| Erster Fundort der 1.336 zusätzlichen Sätze | Anzahl | Möglicher Einsatz |
| --- | ---: | --- |
| Graphics | 819 | Helden, Gegner, Geschosse, Gebäude, Ruinen und Effekte |
| Tilesets/DayTimeCycle | 289 | Zur Tageszeit passende Einheiten und Gebäude |
| PortraitIcons | 220 | Porträts, Status- und Befehlssymbole |
| Sounds/Critters | 8 | Tiergrafiken zwischen den Audiodateien |

**Auswahl für konkrete Spielsituationen**

1. **Minen und Forschung.** `Graphics/CustomGoldMines` liefert 20 zusätzliche Sätze, etwa Goldminen mit Gleisen für Wald und Schnee sowie Kristall-, Silber- und Mithrilminen. Je zwei Bilder sind vorhanden. Diese zuerst als Bau- und Endzustand sichten. Für die bestehenden Goldstufen die Ressource Gold erkennbar lassen. Bei der Schmiede aus QoL die Animation an eine aktive Forschungswarteschlange koppeln.
2. **Porträts bei Schaden.** In `PortraitIcons/newDamagedIcons/NewIcons1_*` von v11 unterscheiden sich bei Rot und Gelb jeweils 34 der 196 Felder vom grünen Satz. In v10 sind es jeweils acht. Nur die tatsächlich passenden Porträtfelder wechseln, damit Aktionssymbole stabil bleiben. Lebensbalken weiterhin zeigen.
3. **Gegnerwellen.** `Graphics/Creeps/Gnoll` enthält normale und dunkle Gnolle mit je 65 Bildern und eigene Todessequenzen. Dazu kommen `Slime/slime.grp` mit 70, `Brigand/BrigandGreen.grp` mit 50 und `Dragon/dragonBlack.grp` mit 50 Bildern. Gnolle für Nahkämpfer, Schleime für regenerative Gegner und den Drachen als Flugboss testen. Seine 177 × 161 Pixel benötigen einen eigenen Maßstab und einen überprüften Bodenpunkt. Vor einer Übernahme jeweils Lauf-, Treffer- und Sterbephasen am Serverzeitpunkt ausrichten.
4. **Zaubereffekte.** Heilung, Giftwolken, magische Geschosse, Feuer und Einschläge liegen unter `Graphics/Spells` und `Graphics/War2AlphaSprites`. Die Heilsequenz mit sechs Bildern eignet sich für Sofortheilung. Für fortdauernde Regeneration bleibt das dezente Partikelsignal am Helden lesbarer.
5. **Tageszeiten.** Zuerst Dämmerung beim Wellenwechsel testen. Die Farbumstellung muss Boden, Gebäude, Wasser und Einheiten gemeinsam erfassen. Teamfarben, Auswahl und Warnanzeigen müssen erkennbar bleiben.

**Gelände und Karten.** Es gibt 73 VR4-, 73 VX4-, 67 CV4- und 75 PPL-Dateien. Die 35 unterschiedlichen VR4-Dateien enthalten auch Lichtvarianten. Alle fünf unterschiedlichen CV4-Tabellen decken die sieben von Castle Carnage verwendeten Übergangspaare mit je 16 Masken ab. Die Prüfung der Kanten ist bestanden. Die jeweilige Zuordnung von Palette, Kacheln und Weggrenzen muss im Spiel getestet werden. Interessant sind insbesondere Glacier, RainyValley, DarkForest, Volcano und sieben Dämmerungsvarianten. Die 13 PUD-Fundstellen ergeben sechs verschiedene 96 × 96-Beispielkarten zu Brücken und eine 32 × 32-Karte. Felsenpass bleibt die einzige Spielkarte.

**Audio und Oberfläche.** 2.786 direkt enthaltene WAV-Dateien besitzen RIFF-Kopfzeilen. Darunter sind 1.647 verschiedene Dateien, 334 davon kommen auch im QoL-Bestand vor. Interessant sind Gebäudegeräusche, Explosionen, Kreaturen und Warnungen. Die zwei separaten `music.mpq` enthalten 20 bzw. 52 WAV-Einträge mit insgesamt 71 unterschiedlichen Dateiinhalten. Darunter sind auch kurze GG-Einträge. Sprache, Lautheit und Schleifen der einzelnen Tonaufnahmen wurden nicht abgehört. Deutsche Stimmen beibehalten. Die 26 BMP-Fundstellen umfassen 14 verschiedene Grafiken, darunter HUD-Ränder für Menschen und Orks. RAW-Dateien enthalten unter anderem Sieg- und Niederlagenmotive. Für die LANcade-Auswertung bleibt das vorhandene Design sinnvoll.

### QoL Packs.zip

569 direkt enthaltene Dateien, darunter 47 GRPs und fünf zusätzliche MPQ-Archive. In den Archiven wurden 41, 41, 44, 33 und 9 weitere GRPs gefunden.

| Bereich | Zusätzliche Bildsätze | Inhalt und Nutzen |
| --- | ---: | --- |
| Pack1 bis Pack5 | 81 | Unter anderem Zauber, Minen, Tiere, Truppen, Porträts und Gebäude. Die ersten vier Archive enthalten auch Landschaftsdaten. |
| Pack5_1/HeroFiles | 19 | Vier Truppenvarianten, 14 Heldenvarianten und ein Porträtsatz. Geeignet für sichtbare Aufwertungen. |
| Pack8_ANIM/AnimBlds | 11 | Sechs Gebäudesequenzen und fünf Sätze mit je 196 Symbolen. Besonders interessant sind Schmiede mit sechs, Kaserne mit neun und Rathaus mit 18 Bildern. |

Es gibt 391 direkte WAV-Dateien und 30 zusätzliche WAV-Fundstellen in den MPQs. 400 Dateiinhalte sind verschieden. 339 Fundstellen liegen unter Pack7_NGAS, 52 unter ChangeBriefings. Die Erweiterungen für Heilkosten, Sammelpunkte, Reparaturen und KI-Verhalten sind als Spielideen prüfbar. Die mitgelieferten W2P-Plugins, EXE-Dateien und Skripte wurden nicht ausgeführt. Castle Carnage berechnet Spielregeln im eigenen Server.

## Technische Grenzen

Der Vergleich unterstützt die drei abweichenden GRPs mit kurzem Dateikopf und zwei unkomprimierte HUD-Sätze. Bei zwölf zusätzlichen Multiplayer-Grafiken und einer QoL-Heilgrafik reichen Pixel über die angegebene Fläche hinaus. Die lokale Vorschau erweitert dafür die Fläche. Vor einer Übernahme muss der Bezugspunkt im Spiel kontrolliert werden. Die vollständigen lokalen Sichtungskopien bleiben außerhalb des Windows-Pakets.
